import { LightningElement, api, track } from 'lwc';
import { FileIndex } from './loftCore';

export default class CodeloftApp extends LightningElement {
  @api theme = 'midnight';
  /** 'READ_WRITE' | 'READ_ONLY'; resolved server side, mirrored here. */
  @api mode = 'READ_ONLY';
  @track results = [];
  index = new FileIndex();

  get envLabel() {
    return this.mode === 'READ_WRITE' ? 'Read-write' : 'Read-only';
  }
  get envClass() {
    return 'badge ' + (this.mode === 'READ_WRITE' ? 'badge-rw' : 'badge-ro');
  }

  @api load(items) {
    this.index.upsert(items);
    this.results = this.index.search('');
  }

  handleSearch(e) {
    this.results = this.index.search(e.target.value);
  }
}
